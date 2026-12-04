/** Faint maker's credit, matching the Explore footer's link styling. */
export const MadeWith = ({ className = '' }: { className?: string }) => (
  <p className={`text-[11px] text-white/35 ${className}`}>
    made with 🔳 by{' '}
    <a
      href="https://gutentag.world"
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="text-white/50 underline decoration-dotted underline-offset-2 hover:text-white"
    >
      sam gutentag
    </a>
  </p>
)
