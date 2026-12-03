// VR (WebXR) for game mode: a headset shows the scene in first person, with physics, and the
// user keeps building by voice (hold B, speak, let go).
//
// - The XR store is made only on a browser that can show VR (a headset browser, or a desktop
//   browser with a PC headset). Other browsers never load or mount any XR code path.
// - Test without a headset: add "?xr=emulate" to the address. A Meta Quest 3 is emulated in the
//   page; a test script moves it through window.__therasXr.device.
// - Entering VR also starts game mode. Leaving game mode ends the VR session. Ending the VR
//   session keeps game mode on the screen.
import type { XRStore, XRStoreOptions } from "@react-three/xr";
import * as THREE from "three";
import { proxy, subscribe } from "valtio";
import { enterGameMode, gameStore } from "./game-store";

type AnyXRStore = XRStore;

export type VrVoice = "idle" | "recording" | "transcribing";

type VrState = {
  /** This browser can show immersive VR (or the emulator is on). */
  supported: boolean;
  /** A VR session is running. */
  presenting: boolean;
  /** The user holds the talk button (B). Read by the voice bridge in the editor shell. */
  talk: boolean;
  /** The voice bridge state, shown on the wrist light. */
  voice: VrVoice;
  /** Ask Theras is working (thinking or building), shown on the wrist light. */
  aiBusy: boolean;
  /** The last error when entering VR failed. */
  error: string | null;
};

export const vrStore = proxy<VrState>({
  supported: false,
  presenting: false,
  talk: false,
  voice: "idle",
  aiBusy: false,
  error: null
});

/**
 * Controller input in VR, written by the VR rig every frame and read by the player.
 * moveX: right is +, moveY: forward is +.
 */
export const vrInput = {
  moveX: 0,
  moveY: 0,
  run: false,
  jump: false,
  /** Set by the right trigger (one push per press); the player clears it. */
  fire: false
};

/** Ray of the right controller for the push, written by the VR rig when the trigger is pressed. */
export const vrFireRay = { origin: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, -1) };

export function clearVrInput() {
  vrInput.moveX = vrInput.moveY = 0;
  vrInput.run = vrInput.jump = vrInput.fire = false;
}

const emulate = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("xr") === "emulate";

let xrStore: AnyXRStore | null = null;
let createStore: ((options: XRStoreOptions) => AnyXRStore) | null = null;

/** The XR store, made on first use. Null until the XR module has loaded (see loadXr). */
export function getXrStore(): AnyXRStore | null {
  if (xrStore || !createStore) return xrStore;
  xrStore = createStore({
    // No emulator from the library: on localhost it would fake a headset for every visit.
    // "?xr=emulate" starts one by itself (startEmulator).
    emulate: false,
    // No browser-made "Enter VR" offer: the editor has its own buttons.
    offerSession: false,
    frameRate: "high",
    // Thumbstick walking and snap turns; no teleport arcs.
    controller: { teleportPointer: false },
    hand: { teleportPointer: false }
  });
  xrStore.subscribe((state, previous) => {
    if (state.session === previous.session) return;
    const presenting = state.session != null && state.mode === "immersive-vr";
    vrStore.presenting = presenting;
    if (!presenting) {
      vrStore.talk = false;
      clearVrInput();
    }
  });
  return xrStore;
}

/** Loads the XR module (only on a VR browser) and makes the store. */
async function loadXr() {
  const module = await import("@react-three/xr");
  createStore = module.createXRStore as typeof createStore;
  return getXrStore();
}

/**
 * Test without a headset: a Meta Quest 3 emulator replaces navigator.xr (also over the browser's
 * own WebXR, which has no device on a desktop). The emulator's own control panel is not used: it
 * brings a second, older three.js that fails in this page. A test script moves the headset and
 * presses the controller buttons through window.__therasXr.device.
 */
async function startEmulator() {
  const { XRDevice, metaQuest3 } = await import("iwer");
  const device = new XRDevice(metaQuest3);
  device.installRuntime({ forceInstall: true });
  (window as unknown as { __therasXr?: unknown }).__therasXr = { device, vr: vrStore, input: vrInput, store: () => xrStore };
}

/** Finds out once whether this browser can show VR. */
async function detectSupport() {
  if (typeof window === "undefined") return;
  if (emulate) {
    await startEmulator();
    await loadXr();
    vrStore.supported = true;
    return;
  }
  try {
    const supported = (await navigator.xr?.isSessionSupported("immersive-vr")) === true;
    if (!supported) return;
    await loadXr();
    vrStore.supported = true;
  } catch {
    // no WebXR here
  }
}
void detectSupport();

/**
 * Enters VR from a click (the browser asks for a click). Starts game mode first when it is off;
 * the targets are the selection, as with Play.
 */
export async function enterVr(targets: string[] = []) {
  const store = getXrStore();
  if (!store || !vrStore.supported) return;
  vrStore.error = null;
  if (!gameStore.active) enterGameMode(targets);
  try {
    await store.enterVR();
  } catch (error) {
    vrStore.error = error instanceof Error ? error.message : String(error);
    console.warn("[vr] could not enter VR:", error);
  }
}

export function exitVr() {
  void xrStore?.getState().session?.end();
}

// Leaving game mode ends the VR session (the headset would show an empty world).
subscribe(gameStore, () => {
  if (!gameStore.active && vrStore.presenting) exitVr();
});
