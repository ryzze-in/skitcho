export interface WorkflowStep {
  label: string;
  hint: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  { label: "Connect", hint: "Connect the Skitch over Bluetooth." },
  { label: "Set up", hint: "Remove the hoop and let the machine home." },
  { label: "Choose design", hint: "Choose a PES, PEC, DST, EXP or JEF file." },
  { label: "Place", hint: "Drag the design into place inside the hoop." },
  { label: "Transfer", hint: "Send the design to the machine over Bluetooth." },
  { label: "Check hoop", hint: "Let the machine trace the embroidery area." },
  { label: "Sew", hint: "Press Start on the machine and monitor progress." },
  { label: "Finished", hint: "Design finished. Remove the hoop or repeat it." },
];
