import { Check } from "lucide-react";

export type FlowStep = 1 | 2 | 3 | 4 | 5;

const STEPS: { step: FlowStep; label: string }[] = [
  { step: 1, label: "Upload" },
  { step: 2, label: "OCR Scan" },
  { step: 3, label: "Edit In Place" },
  { step: 4, label: "Reconstruct" },
  { step: 5, label: "Export" },
];

interface WorkflowStepperProps {
  currentStep: FlowStep;
}

export function WorkflowStepper({ currentStep }: WorkflowStepperProps) {
  return (
    <nav
      aria-label="Document editing workflow"
      className="flex items-center gap-1.5 overflow-x-auto border-b border-[#d3d3d3] bg-[#f5f5f5] px-4 py-2"
    >
      {STEPS.map((item, idx) => {
        const isDone = item.step < currentStep;
        const isCurrent = item.step === currentStep;
        return (
          <div key={item.step} className="flex items-center gap-1.5 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
                isCurrent
                  ? "bg-[#00698f] text-white"
                  : isDone
                  ? "bg-[#007c00]/15 text-[#007c00]"
                  : "bg-[#ebebeb] text-[#636363]"
              }`}
            >
              {isDone ? (
                <Check className="h-3 w-3" />
              ) : (
                <span>{item.step}.</span>
              )}
              <span>{item.label}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <span className="h-px w-4 bg-[#d3d3d3]" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </nav>
  );
}
