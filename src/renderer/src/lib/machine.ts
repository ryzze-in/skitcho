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

export function statusInfo(status: number): StatusInfo {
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
  informational?: boolean;
  rollback?: number;
}

/** Error codes from Artspira, translated and documented by the ZigZag project. */
export function errorHelp(code: number): ErrorHelp | null {
  if (code === NO_ERROR) return null;
  const fallback: ErrorHelp = {
    title: "Maschinenfehler",
    description: "Die Maschine meldet ein Problem, das Skitcho noch nicht kennt.",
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

export function formatErrorCode(code: number): string {
  return `0x${code.toString(16).padStart(2, "0").toUpperCase()}`;
}
