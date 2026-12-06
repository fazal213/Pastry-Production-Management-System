
import { useId, useState, type ComponentProps } from "react";

// Preserve standard HTML input properties.
type PasswordFieldProps = Omit<
    ComponentProps<"input">,
    "type" | "id"
> & {
    label: string;
    hint?: string;
};

export default function PasswordField({
    label,
    hint,
    ...props
}: PasswordFieldProps) {

    // Passwords are hidden by default.
    const [visible, setVisible] = useState(false);

    // Generate unique IDs for accessible labels.
    const inputId = useId();
    const hintId = `${inputId}-hint`;

    return (
        <div className="password-field">

            <label htmlFor={inputId}>
                {label}
            </label>

            <div className="password-input-wrapper">

                <input
                    {...props}
                    id={inputId}
                    type={visible ? "text" : "password"}
                    aria-describedby={hint ? hintId : undefined}
                />

                {/* Toggle visibility without submitting the form. */}
                <button
                    type="button"
                    className="password-toggle"
                    aria-label={
                        visible
                            ? `Hide ${label}`
                            : `Show ${label}`
                    }
                    title={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(previous => !previous)}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        {visible ? (
                            <>
                                {/* Eye-off icon */}
                                <path d="m3 3 18 18" />
                                <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                                <path d="M9.9 5.2A11 11 0 0 1 12 5c6 0 10 7 10 7a16 16 0 0 1-2.1 2.9" />
                                <path d="M6.5 6.5C3.7 8.4 2 12 2 12s4 7 10 7a9.4 9.4 0 0 0 5.5-1.7" />
                            </>
                        ) : (
                            <>
                                {/* Eye icon */}
                                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
                                <circle cx="12" cy="12" r="3" />
                            </>
                        )}
                    </svg>
                </button>

            </div>

            {hint && (
                <small id={hintId}>
                    {hint}
                </small>
            )}

        </div>
    );
}
