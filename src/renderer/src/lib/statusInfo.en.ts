import type { StatusInfo } from "./machine";

export const STATUS_INFO_EN: Record<number, StatusInfo> = {
  0x00: {
    label: "Homing needed",
    hint: "Remove the hoop and press Accept on the machine.",
    tone: "waiting",
  },
  0x01: { label: "Winding bobbin", hint: "The machine is winding the bobbin.", tone: "busy" },
  0x10: { label: "Ready", hint: "The machine is ready for a design.", tone: "good" },
  0x11: {
    label: "Ready to sew",
    hint: "Press Start/Pause on the machine to begin.",
    tone: "waiting",
  },
  0x12: {
    label: "Receiving data",
    hint: "The embroidery file is being transferred to the machine.",
    tone: "busy",
  },
  0x20: {
    label: "Hoop check",
    hint: "Press Accept on the machine.",
    tone: "waiting",
  },
  0x21: {
    label: "Checking hoop",
    hint: "The machine is tracing the embroidery area.",
    tone: "busy",
  },
  0x22: {
    label: "Hoop check complete",
    hint: "The embroidery area is clear. You can start.",
    tone: "good",
  },
  0x30: { label: "Sewing", hint: "The machine is embroidering your design.", tone: "busy" },
  0x31: {
    label: "Finished sewing",
    hint: "You can remove the hoop or start again.",
    tone: "good",
  },
  0x32: {
    label: "Interrupted",
    hint: "Check the error and then resume sewing.",
    tone: "bad",
  },
  0x40: {
    label: "Thread change",
    hint: "Insert the new thread and confirm on the machine.",
    tone: "waiting",
  },
  0x41: {
    label: "Paused",
    hint: "Press Start/Pause on the machine to continue.",
    tone: "waiting",
  },
  0x42: {
    label: "Stopped",
    hint: "Fix the error on the machine and then continue.",
    tone: "bad",
  },
  0x50: {
    label: "Hoop clearance",
    hint: "The machine is waiting for confirmation on the device.",
    tone: "waiting",
  },
  0x51: {
    label: "Moving hoop",
    hint: "The machine is moving the hoop clear.",
    tone: "busy",
  },
  0x60: { label: "Receiving", hint: "Data is being received.", tone: "busy" },
  0x61: { label: "Received", hint: "Data has been received.", tone: "good" },
  0xff: { label: "Connecting …", hint: "Bluetooth connection is being established.", tone: "busy" },
};
