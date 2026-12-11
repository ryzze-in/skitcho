import type { SkitchoApi } from "../../preload";

declare global {
  interface Window {
    skitcho: SkitchoApi;
  }
}

export {};
