import type { Language } from "./preferences";
import { ERROR_HELP_EN, ERROR_HELP_EN_FALLBACK } from "./errorHelp.en";
import { STATUS_INFO_EN } from "./statusInfo.en";

export const MachineStatus = {
  Initial: 0x00,
  LowerThread: 0x01,
  Idle: 0x10,
  SewingWait: 0x11,
  SewingDataReceive: 0x12,
  MaskTraceLockWait: 0x20,
  MaskTracing: 0x21,
  MaskTraceComplete: 0x22,
  Sewing: 0x30,
  SewingComplete: 0x31,
  SewingInterruption: 0x32,
  ColorChangeWait: 0x40,
  Pause: 0x41,
  Stop: 0x42,
  HoopAvoidance: 0x50,
  HoopAvoidanceInProgress: 0x51,
  RlReceiving: 0x60,
  RlReceived: 0x61,
  Unknown: 0xdd,
  Connecting: 0xff,
} as const;

export type MachineStatus = (typeof MachineStatus)[keyof typeof MachineStatus];

export const NO_ERROR = 0xdd;

export interface MachineInfo {
  serialNumber: string;
  modelNumber: string;
  softwareVersion: string;
  bluetoothVersion: number;
  maxWidth: number;
  maxHeight: number;
  macAddress: string;
  serviceCount?: number;
  totalCount?: number;
}

export interface PatternInfo {
  boundLeft: number;
  boundTop: number;
  boundRight: number;
  boundBottom: number;
  totalTime: number;
  totalStitches: number;
  speed: number;
}

export interface SewingProgress {
  currentStitch: number;
  currentTime: number;
  stopTime: number;
  positionX: number;
  positionY: number;
}

export const EMPTY_PATTERN_INFO: PatternInfo = {
  boundLeft: 0,
  boundTop: 0,
  boundRight: 0,
  boundBottom: 0,
  totalTime: 0,
  totalStitches: 0,
  speed: 0,
};

export const EMPTY_PROGRESS: SewingProgress = {
  currentStitch: 0,
  currentTime: 0,
  stopTime: 0,
  positionX: 0,
  positionY: 0,
};

export interface StatusInfo {
  label: string;
  hint: string;
  tone: "neutral" | "busy" | "waiting" | "good" | "warn" | "bad";
}

const STATUS_INFO: Record<number, StatusInfo> = {
  [MachineStatus.Initial]: {
    label: "Aufstellen nötig",
    hint: "Rahmen abnehmen und die Accept-Taste am Gerät drücken.",
    tone: "waiting",
  },
  [MachineStatus.LowerThread]: {
    label: "Spulenwicklung",
    hint: "Die Maschine wickelt gerade die Spule.",
    tone: "busy",
  },
  [MachineStatus.Idle]: {
    label: "Bereit",
    hint: "Die Maschine ist bereit für ein Design.",
    tone: "good",
  },
  [MachineStatus.SewingWait]: {
    label: "Bereit zum Sticken",
    hint: "Am Gerät Start/Pause drücken, um zu beginnen.",
    tone: "waiting",
  },
  [MachineStatus.SewingDataReceive]: {
    label: "Empfängt Daten",
    hint: "Die Stickdatei wird an die Maschine übertragen.",
    tone: "busy",
  },
  [MachineStatus.MaskTraceLockWait]: {
    label: "Rahmenprüfung",
    hint: "Am Gerät die Accept-Taste drücken.",
    tone: "waiting",
  },
  [MachineStatus.MaskTracing]: {
    label: "Rahmen wird geprüft",
    hint: "Der Rahmen fährt den Stickbereich ab.",
    tone: "busy",
  },
  [MachineStatus.MaskTraceComplete]: {
    label: "Rahmenprüfung fertig",
    hint: "Der Stickbereich ist frei. Jetzt starten.",
    tone: "good",
  },
  [MachineStatus.Sewing]: {
    label: "Stickt",
    hint: "Die Maschine stickt dein Design.",
    tone: "busy",
  },
  [MachineStatus.SewingComplete]: {
    label: "Fertig gestickt",
    hint: "Du kannst den Rahmen abnehmen oder neu starten.",
    tone: "good",
  },
  [MachineStatus.SewingInterruption]: {
    label: "Unterbrochen",
    hint: "Prüfe den Fehler und setze das Sticken danach fort.",
    tone: "bad",
  },
  [MachineStatus.ColorChangeWait]: {
    label: "Fadenwechsel",
    hint: "Neuen Faden einfädeln und am Gerät bestätigen.",
    tone: "waiting",
  },
  [MachineStatus.Pause]: {
    label: "Pausiert",
    hint: "Am Gerät Start/Pause drücken, um weiterzusticken.",
    tone: "waiting",
  },
  [MachineStatus.Stop]: {
    label: "Gestoppt",
    hint: "Fehler am Gerät beheben. Danach kann fortgesetzt werden.",
    tone: "bad",
  },
  [MachineStatus.HoopAvoidance]: {
    label: "Rahmen-Ausweichposition",
    hint: "Die Maschine wartet auf eine Bestätigung am Gerät.",
    tone: "waiting",
  },
  [MachineStatus.HoopAvoidanceInProgress]: {
    label: "Rahmen bewegt sich",
    hint: "Die Maschine fährt den Rahmen in die Ausweichposition.",
    tone: "busy",
  },
  [MachineStatus.RlReceiving]: {
    label: "Empfängt",
    hint: "Daten werden empfangen.",
    tone: "busy",
  },
  [MachineStatus.RlReceived]: {
    label: "Empfangen",
    hint: "Daten wurden empfangen.",
    tone: "good",
  },
  [MachineStatus.Connecting]: {
    label: "Verbinde …",
    hint: "Bluetooth-Verbindung wird aufgebaut.",
    tone: "busy",
  },
};

export function statusInfo(status: number, language: Language = "en"): StatusInfo {
  if (language === "en") {
    return (
      STATUS_INFO_EN[status] ?? {
        label: "Unknown state",
        hint: `The machine reports status 0x${status.toString(16).padStart(2, "0")}.`,
        tone: "neutral",
      }
    );
  }
  return (
    STATUS_INFO[status] ?? {
      label: "Unbekannter Zustand",
      hint: `Die Maschine meldet Status 0x${status.toString(16).padStart(2, "0")}.`,
      tone: "neutral",
    }
  );
}

export function statusName(status: number): string {
  return statusInfo(status).label;
}

export function isBusyStatus(status: number): boolean {
  return (
    status === MachineStatus.Sewing ||
    status === MachineStatus.MaskTracing ||
    status === MachineStatus.SewingDataReceive ||
    status === MachineStatus.HoopAvoidanceInProgress ||
    status === MachineStatus.RlReceiving ||
    status === MachineStatus.LowerThread
  );
}

export function isPausedStatus(status: number): boolean {
  return (
    status === MachineStatus.Pause ||
    status === MachineStatus.Stop ||
    status === MachineStatus.SewingInterruption ||
    status === MachineStatus.ColorChangeWait
  );
}

export function canUpload(status: number): boolean {
  return (
    status === MachineStatus.Idle ||
    status === MachineStatus.SewingWait ||
    status === MachineStatus.MaskTraceComplete ||
    status === MachineStatus.SewingComplete ||
    status === MachineStatus.Pause ||
    status === MachineStatus.Stop
  );
}

export function canMaskTrace(status: number, hasProgress: boolean): boolean {
  if (status === MachineStatus.Idle || status === MachineStatus.MaskTraceComplete) {
    return true;
  }
  return status === MachineStatus.SewingWait && !hasProgress;
}

export function canStart(status: number): boolean {
  return (
    status === MachineStatus.MaskTraceComplete ||
    status === MachineStatus.Idle ||
    status === MachineStatus.SewingWait ||
    status === MachineStatus.SewingComplete
  );
}

export function canResume(status: number): boolean {
  return (
    status === MachineStatus.Pause ||
    status === MachineStatus.SewingInterruption
  );
}

export function canAdjustStitch(status: number, currentStitch: number): boolean {
  return (
    status === MachineStatus.Pause ||
    status === MachineStatus.Stop ||
    status === MachineStatus.SewingInterruption ||
    (status === MachineStatus.SewingWait && currentStitch > 0)
  );
}

export interface ErrorHelp {
  title: string;
  description: string;
  steps: string[];
  causes?: string[];
  category?: string;
  informational?: boolean;
  rollback?: number;
}

export interface ErrorContext {
  timestamp: number;
  code: number;
  status: number;
  previousStatus: number;
  stitch: number;
  totalStitches: number;
  positionX: number;
  positionY: number;
  threadLabel?: string;
  threadColor?: string;
  model?: string;
  firmware?: string;
  serial?: string;
  rawState?: string;
  mode?: string;
}

interface ErrorMeta {
  causes: string[];
  category: string;
}

const ERROR_META: Record<number, ErrorMeta> = {
  0x00: {
    category: "Maschine",
    causes: [
      "Die Nadel steht noch unten",
      "Der vorherige Stopp wurde nicht mit gehobener Nadel beendet",
    ],
  },
  0x01: {
    category: "Sicherheit",
    causes: [
      "Faden hat sich um Nadel oder Spulenkorb gewickelt",
      "Spulenkorb sitzt nicht richtig oder ist beschädigt",
      "Nadel trifft Rahmen, Stoffkante oder Stickvlies",
      "Stoff ist zu dick, zu hoch aufgespannt oder der Rahmen stößt an",
      "Nadel ist verbogen oder nicht richtig eingesetzt",
    ],
  },
  0x02: {
    category: "Spulenwickler",
    causes: [
      "Faden hat sich im Spulenwickler verheddert",
      "Spulenwelle blockiert",
    ],
  },
  0x03: {
    category: "Spulenwickler",
    causes: [
      "Spulenwelle ist nicht nach vorn geschoben",
      "Spule sitzt nicht korrekt auf der Welle",
    ],
  },
  0x20: {
    category: "Maschine",
    causes: [
      "Stichplattenabdeckung ist nicht eingerastet",
      "Spulenkorb liegt nicht richtig in der Aufnahme",
    ],
  },
  0x21: {
    category: "Maschine",
    causes: ["Der Nadel-Einfädelhebel wurde nicht zurückgelegt"],
  },
  0x60: {
    category: "Oberfaden",
    causes: [
      "Oberfaden ist gerissen oder aus der Nadel gesprungen",
      "Faden ist nicht korrekt durch die Fadenführung eingefädelt",
      "Fadenspannung ist zu hoch oder der Faden klemmt",
      "Nadel ist verbogen, stumpf oder verstopft",
      "Garn ist zu dick, rau oder verknotet",
      "Stoff oder Stickvlies ist zu dick für die aktuelle Geschwindigkeit",
    ],
  },
  0x61: {
    category: "Unterfaden",
    causes: [
      "Spule ist leer oder fast leer",
      "Spule ist falsch herum eingelegt",
      "Spulenkorb ist verschmutzt oder beschädigt",
      "Unterfaden hat sich verheddert oder klemmt",
      "Spulenfaden wurde nicht nach oben geholt",
    ],
  },
  0x62: {
    category: "Oberfaden",
    causes: [
      "Der Faden liegt beim Start nicht unter dem Nähfuß",
      "Das Fadenende ist zu kurz",
      "Die Nadel wurde nicht vollständig eingefädelt",
      "Der Stoff wurde beim Start zu schnell bewegt",
    ],
  },
  0x63: {
    category: "Fadenabschneider",
    causes: [
      "Fadenrest blockiert den Abschneider",
      "Der Abschneider wurde nicht zurückgesetzt",
    ],
  },
  0x70: {
    category: "Rahmen",
    causes: [
      "Design ist für den montierten Rahmen zu groß",
      "Falscher Rahmen ausgewählt",
      "Rahmen liegt nicht korrekt auf",
    ],
  },
  0x71: {
    category: "Rahmen",
    causes: ["Kein Rahmen montiert", "Rahmen wird nicht erkannt"],
  },
  0x72: {
    category: "Aufstellen",
    causes: [
      "Die Maschine braucht ihre Ausgangsposition",
      "Der Rahmen war beim Aufstellen noch montiert",
    ],
  },
  0x80: {
    category: "Wartung",
    causes: [
      "Die Maschine hat die empfohlene Stichzahl für einen Service erreicht",
    ],
  },
  0x98: {
    category: "Bedienung",
    causes: [
      "Die Stichposition wurde in einem Zustand geändert, in dem die Maschine das nicht erlaubt",
    ],
  },
};

const INTERNAL_ERROR_META: ErrorMeta = {
  category: "Maschine",
  causes: [
    "Interner Fehler in der Maschinensteuerung",
    "Mechanik oder Motor wurde blockiert",
    "Stromversorgung war kurz unterbrochen",
    "Firmware oder Sensor hat unerwartet reagiert",
  ],
};

const UNKNOWN_ERROR_META: ErrorMeta = {
  category: "Unbekannt",
  causes: [
    "Die Maschine überträgt zu diesem Code keine einzelne Ursache",
    "Ursache anhand der Rohdaten und des Fehlerverlaufs eingrenzen",
    "Wenn der Fehler bleibt: Brother-Service mit dem Diagnosebericht kontaktieren",
  ],
};

/** Error codes from Artspira, translated and documented by the ZigZag project. */
function errorHelpDeBase(code: number): ErrorHelp | null {
  if (code === NO_ERROR) return null;
  const fallback: ErrorHelp = {
    title: "Maschinenfehler",
    description:
      "Die Maschine meldet einen nicht dokumentierten Fehlercode. Eine genaue Ursache wird nicht übertragen – nutze „Details & Diagnose“ für Kontext und Rohdaten.",
    steps: [
      "Prüfe die Anzeige und die Fehlernummer an der Maschine.",
      "Schalte die Maschine aus und wieder ein, wenn der Fehler bleibt.",
    ],
  };
  switch (code) {
    case 0x00:
      return {
        title: "Nadel unten",
        description: "Die Nadel muss für den nächsten Schritt oben stehen.",
        steps: ["Nadelposition-Taste drücken, um die Nadel zu heben."],
      };
    case 0x01:
      return {
        title: "Sicherheitsfehler",
        description: "Die Maschine hat etwas am Stickbereich erkannt.",
        steps: [
          "Faden über dem Stoff und die Nadel entfernen.",
          "Faden unter dem Stoff entfernen und den Spulenkorb reinigen.",
          "Spulenkorb auf Kratzer und Verschmutzungen prüfen.",
          "Sticknadel wieder einsetzen.",
          "Prüfen, ob die Spule richtig herum eingelegt ist.",
        ],
      };
    case 0x02:
      return {
        title: "Spulenwickler-Stopp",
        description: "Die Sicherung des Spulenwicklers hat ausgelöst.",
        steps: ["Prüfen, ob der Faden verheddert ist."],
      };
    case 0x03:
      return {
        title: "Spulenwickler",
        description: "Es gibt ein Problem mit dem Spulenfaden.",
        steps: ["Die Spulenwelle nach vorn schieben."],
      };
    case 0x10:
    case 0x11:
    case 0x12:
    case 0x13:
    case 0x14:
    case 0x15:
    case 0x16:
    case 0x17:
    case 0x18:
    case 0x19:
    case 0x1a:
    case 0x1b:
    case 0x1c:
      return {
        title: "Maschine neu starten",
        description: "Intern ist etwas schiefgelaufen.",
        steps: [
          "Maschine aus- und wieder einschalten.",
          "Wenn es erneut passiert, Fehlercode notieren und den Brother-Support kontaktieren.",
        ],
      };
    case 0x20:
      return {
        title: "Stichplattenabdeckung",
        description: "Die Abdeckung der Stichplatte sitzt nicht richtig.",
        steps: [
          "Stichplattenabdeckung wieder aufsetzen.",
          "Spulenkorb prüfen (richtig eingelegt, keine Kratzer) und Abdeckung schließen.",
        ],
      };
    case 0x21:
      return {
        title: "Einfädelhebel",
        description: "Der Nadel-Einfädelhebel ist nicht in seiner Ruheposition.",
        steps: ["Den Einfädelhebel wieder nach oben drücken."],
      };
    case 0x60:
      return {
        title: "Oberfaden gerissen",
        description: "Der Oberfaden ist gerissen oder aus der Nadel gesprungen.",
        steps: [
          "Oberfaden neu einfädeln.",
          "Wenn es wieder passiert: Sticknadel wechseln und neu einfädeln.",
        ],
        rollback: 6,
      };
    case 0x61:
      return {
        title: "Spulenfaden fast leer",
        description: "Der Unterfaden geht zur Neige.",
        steps: [
          "Spule neu aufwickeln und einsetzen.",
          "Den Spulenfaden vor dem Weiternähen nach oben holen.",
        ],
        rollback: 2,
      };
    case 0x62:
      return {
        title: "Oberfaden am Start",
        description: "Der Oberfaden wurde beim Start nicht erfasst.",
        steps: [
          "Accept-Taste am Gerät drücken.",
          "Oberfaden neu einfädeln.",
          "Wenn es wieder passiert: Sticknadel wechseln und neu einfädeln.",
        ],
        rollback: 21,
      };
    case 0x63:
      return {
        title: "Fadenabschneider",
        description: "Der Fadenabschneider meldet ein Problem.",
        steps: ["Accept-Taste am Gerät drücken."],
      };
    case 0x70:
      return {
        title: "Falscher Rahmen",
        description: "Dieser Rahmen kann das Design nicht sticken.",
        steps: ["Einen Rahmen verwenden, in den das Design passt."],
      };
    case 0x71:
      return {
        title: "Kein Rahmen",
        description: "Es ist kein Stickrahmen an der Maschine.",
        steps: ["Stickrahmen anbringen."],
      };
    case 0x72:
      return {
        title: "Maschine aufstellen",
        description: "Die Maschine muss ihre Ausgangsposition finden.",
        steps: [
          "Stickrahmen von der Maschine nehmen.",
          "Accept-Taste am Gerät drücken.",
          "Warten, bis der Arm seine Startposition erreicht hat.",
          "Rahmen wieder anbringen.",
        ],
        informational: true,
      };
    case 0x80:
      return {
        title: "Wartung fällig",
        description: "Die Maschine empfiehlt nach vielen Stichen einen Service.",
        steps: ["Bei Gelegenheit den Brother-Service kontaktieren. Weitersticken ist möglich."],
      };
    case 0x98:
      return {
        title: "Änderung nicht möglich",
        description: "Die Maschine hat die Änderung der Stichposition abgelehnt.",
        steps: ["Erneut versuchen, während die Maschine pausiert ist."],
      };
    default:
      return fallback;
  }
}


/** Error codes with likely causes and a human category. */
function errorHelpDe(code: number): ErrorHelp | null {
  const help = errorHelpDeBase(code);
  if (!help) return null;
  const meta =
    ERROR_META[code] ??
    (code >= 0x10 && code <= 0x1c ? INTERNAL_ERROR_META : UNKNOWN_ERROR_META);
  return {
    ...help,
    causes: meta.causes,
    category: meta.category,
  };
}

export function errorHelp(code: number, language: Language = "en"): ErrorHelp | null {
  if (code === NO_ERROR) return null;
  if (language === "en") {
    return ERROR_HELP_EN[code] ?? ERROR_HELP_EN_FALLBACK;
  }
  return errorHelpDe(code);
}

export function formatErrorCode(code: number): string {
  return `0x${code.toString(16).padStart(2, "0").toUpperCase()}`;
}
