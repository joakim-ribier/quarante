// A button that opens the phone's or computer's photo picker.

interface Props {
  label: string;
  /** The button's look; the admin's light button by default. */
  className?: string;
  isMultiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}

export function PhotoFiles({ label, className = "btn light", isMultiple, disabled, onFiles }: Props) {
  return (
    <label className={className + (disabled ? " disabled" : "")} aria-disabled={disabled}>
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        multiple={isMultiple}
        className="visually-hidden"
        disabled={disabled}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // the same photos can be picked again
          if (files.length > 0) onFiles(files);
        }}
      />
    </label>
  );
}
