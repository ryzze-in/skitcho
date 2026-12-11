import type { SkitchoApi } from "./index";

declare global {
  interface Window {
    skitcho: SkitchoApi;
  }
}
