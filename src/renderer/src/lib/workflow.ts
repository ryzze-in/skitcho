export interface WorkflowStep {
  label: string;
  hint: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  { label: "Verbinden", hint: "Bluetooth-Verbindung zur Skitch herstellen." },
  { label: "Aufstellen", hint: "Rahmen abnehmen und die Maschine aufstellen lassen." },
  { label: "Design wählen", hint: "PES, PEC, DST, EXP oder JEF öffnen." },
  { label: "Platzieren", hint: "Das Design im Rahmen an die richtige Stelle ziehen." },
  { label: "Übertragen", hint: "Design per Bluetooth auf die Maschine senden." },
  { label: "Rahmen prüfen", hint: "Die Maschine fährt den Stickbereich zur Kontrolle ab." },
  { label: "Sticken", hint: "Start am Gerät drücken und den Fortschritt verfolgen." },
  { label: "Fertig", hint: "Design ist gestickt. Rahmen abnehmen oder wiederholen." },
];
