interface QuantityStepperProps {
  name: string;
  quantity: number;
  onDecrease: () => void;
  onIncrease: () => void;
}

export default function QuantityStepper({
  name,
  quantity,
  onDecrease,
  onIncrease,
}: QuantityStepperProps) {
  return (
    <div className="stepper">
      <button
        type="button"
        onClick={onDecrease}
        aria-label={`Decrease ${name}`}
      >
        −
      </button>
      <span className="tabular" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrease}
        aria-label={`Increase ${name}`}
      >
        +
      </button>
    </div>
  );
}
