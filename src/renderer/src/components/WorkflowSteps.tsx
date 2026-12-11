import { currentStep, useAppStore } from "../store/useAppStore";
import { WORKFLOW_STEPS } from "../lib/workflow";
import { CheckIcon } from "./Icons";

export function WorkflowSteps() {
  const step = useAppStore(currentStep);

  return (
    <div className="workflow">
      <div className="workflow-head">
        <span>Einrichtung</span>
        <span className="workflow-count">
          Schritt {Math.min(step, 8)} von {WORKFLOW_STEPS.length}
        </span>
      </div>
      <ol className="workflow-list">
        {WORKFLOW_STEPS.map((item, index) => {
          const number = index + 1;
          const state = number < step ? "done" : number === step ? "active" : "todo";
          return (
            <li key={item.label} className={`workflow-step ${state}`}>
              <span className="workflow-marker">
                {state === "done" ? <CheckIcon size={13} /> : number}
              </span>
              <span className="workflow-copy">
                <span className="workflow-label">{item.label}</span>
                {state === "active" ? <span className="workflow-hint">{item.hint}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
